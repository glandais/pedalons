package fr.pedalons.infrastructure.imgproxy;

import fr.pedalons.infrastructure.storage.StorageService;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.ws.rs.core.Response;
import java.io.InputStream;
import org.eclipse.microprofile.rest.client.inject.RestClient;

@ApplicationScoped
public class ImgProxyService {

  @Inject @RestClient ImgProxyClient imgProxyClient;

  @Inject ImgProxySigner signer;

  @Inject StorageService storageService;

  public Response getPhoto(String accept, String key, Integer width, Integer height) {
    String source = ImgProxySigner.encodeSource(storageService.getS3Path(key));
    String signature = signer.signFit(width, height, source);
    return imgProxyClient.getImage(accept, signature, width, height, source);
  }

  public InputStream getPhotoContent(String accept, String key, Integer width, Integer height) {
    String source = ImgProxySigner.encodeSource(storageService.getS3Path(key));
    String signature = signer.signFit(width, height, source);
    return imgProxyClient.getImageContent(accept, signature, width, height, source);
  }
}
